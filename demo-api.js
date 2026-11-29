/*
 * Clicker Diapers public demo API.
 * All accounts and conversations stay in this visitor's browser (localStorage).
 * Do not enter real personal information. This is not an authentication service.
 */
(() => {
  const STORAGE_KEY = 'clicker-diapers-demo-v1';
  const SESSION_KEY = 'clicker-diapers-demo-session-v1';
  const now = () => Date.now();
  const seed = () => ({
    users: [
      { id: 9001, name: 'Familia de prueba', email: 'familia@demo.test', password: 'DemoFamilia2026', age: 35, location: 'Zaragoza', role: 'family', status: 'active', created_at: now(), bio: '', hourly_rate: null, experience_years: null, education: '', languages: [], services: [], availability: [], photo_data: null },
      { id: 9002, name: 'Cuidadora de prueba', email: 'cuidadora@demo.test', password: 'DemoCuidadora2026', age: 28, location: 'Zaragoza', role: 'caregiver', status: 'active', created_at: now(), bio: 'Perfil ficticio para probar Clicker Diapers. No representa a una persona real.', hourly_rate: 12, experience_years: 3, education: 'Dato de ejemplo', languages: ['Español'], services: ['Cuidado infantil'], availability: ['Lunes', 'Martes', 'Miércoles'], photo_data: null }
    ],
    conversations: [], messages: [], nextUserId: 9003, nextConversationId: 1, nextMessageId: 1
  });
  const readState = () => {
    try { const state = JSON.parse(localStorage.getItem(STORAGE_KEY)); if (state && Array.isArray(state.users)) return state; }
    catch {}
    const state = seed(); localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return state;
  };
  const save = state => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const sessionId = () => Number(localStorage.getItem(SESSION_KEY)) || null;
  const currentUser = state => state.users.find(user => user.id === sessionId() && user.status === 'active') || null;
  const publicUser = user => ({ id: user.id, email: user.email, name: user.name, age: user.age, location: user.location, role: user.role });
  const publicCaregiver = user => ({ id: user.id, name: user.name, location: user.location, bio: user.bio || '', hourly_rate: user.hourly_rate ?? null, experience_years: user.experience_years ?? null, education: user.education || '', languages: user.languages || [], services: user.services || [], availability: user.availability || [], photo_data: user.photo_data || null, rating: null, review_count: 0, verified: false });
  const response = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
  const fail = (status, error) => response(status, { error });
  const decode = async init => { try { return init?.body ? JSON.parse(init.body) : {}; } catch { return {}; } };
  const getUser = (state, id) => state.users.find(user => user.id === Number(id) && user.status === 'active');
  const authorized = state => currentUser(state);
  const permitted = (state, role) => authorized(state)?.role === role;
  const parseList = value => Array.isArray(value) ? value : [];

  async function demoFetch(input, init = {}) {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (!url.pathname.startsWith('/api/')) return window.__clickerRealFetch(input, init);
    const method = String(init.method || 'GET').toUpperCase();
    const body = await decode(init);
    const state = readState();
    const route = url.pathname;

    if (method === 'GET' && route === '/api/me') {
      const user = authorized(state); return response(200, { user: user ? publicUser(user) : null });
    }
    if (method === 'POST' && route === '/api/register') {
      const name = String(body.name || '').trim().slice(0, 100);
      const email = String(body.email || '').trim().toLowerCase().slice(0, 254);
      const locationName = String(body.location || '').trim().slice(0, 100);
      const age = Number(body.age);
      if (!name || !locationName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'Revisa el nombre, el correo y la localidad. Usa datos ficticios en esta demo.');
      if (!Number.isInteger(age) || age < 18 || age > 120) return fail(400, 'Debes tener al menos 18 años para crear una cuenta.');
      if (!['family', 'caregiver'].includes(body.role) || typeof body.password !== 'string' || body.password.length < 10) return fail(400, 'Elige un tipo de cuenta y usa una contraseña de al menos 10 caracteres.');
      if (state.users.some(user => user.email === email)) return fail(409, 'Ya existe una cuenta de prueba con ese correo en este navegador.');
      const user = { id: state.nextUserId++, name, email, password: body.password, age, location: locationName, role: body.role, status: 'active', created_at: now(), bio: '', hourly_rate: null, experience_years: null, education: '', languages: [], services: [], availability: [], photo_data: null };
      state.users.push(user); save(state); localStorage.setItem(SESSION_KEY, String(user.id));
      return response(201, { user: publicUser(user) });
    }
    if (method === 'POST' && route === '/api/login') {
      const email = String(body.email || '').trim().toLowerCase();
      const user = state.users.find(item => item.email === email && item.password === body.password && item.role === body.role && item.status === 'active');
      if (!user) return fail(401, 'Correo, contraseña o tipo de cuenta incorrectos.');
      localStorage.setItem(SESSION_KEY, String(user.id)); return response(200, { user: publicUser(user) });
    }
    if (method === 'POST' && route === '/api/logout') {
      localStorage.removeItem(SESSION_KEY); return response(200, { ok: true });
    }

    if (method === 'GET' && route === '/api/caregivers') {
      if (!permitted(state, 'family')) return fail(403, 'La búsqueda de cuidadores está disponible para familias.');
      const locationFilter = String(url.searchParams.get('location') || '').toLocaleLowerCase('es');
      const minPrice = url.searchParams.has('min_price') ? Number(url.searchParams.get('min_price')) : null;
      const maxPrice = url.searchParams.has('max_price') ? Number(url.searchParams.get('max_price')) : null;
      const minExperience = url.searchParams.has('min_experience') ? Number(url.searchParams.get('min_experience')) : null;
      const language = String(url.searchParams.get('language') || '').toLocaleLowerCase('es');
      const availability = url.searchParams.get('availability') || '';
      const all = state.users.filter(user => user.role === 'caregiver' && user.status === 'active' && (!locationFilter || user.location.toLocaleLowerCase('es').includes(locationFilter)));
      let caregivers = all.map(publicCaregiver).filter(person =>
        (minPrice == null || (person.hourly_rate != null && person.hourly_rate >= minPrice)) &&
        (maxPrice == null || (person.hourly_rate != null && person.hourly_rate <= maxPrice)) &&
        (minExperience == null || (person.experience_years != null && person.experience_years >= minExperience)) &&
        (!language || person.languages.some(item => item.toLocaleLowerCase('es').includes(language))) &&
        (!availability || person.availability.includes(availability))
      );
      const sort = url.searchParams.get('sort');
      if (sort === 'price_asc') caregivers.sort((a, b) => (a.hourly_rate ?? Infinity) - (b.hourly_rate ?? Infinity));
      if (sort === 'price_desc') caregivers.sort((a, b) => (b.hourly_rate ?? -Infinity) - (a.hourly_rate ?? -Infinity));
      return response(200, { caregivers, total: all.length, count: caregivers.length });
    }
    const caregiverMatch = route.match(/^\/api\/caregivers\/(\d+)$/);
    if (method === 'GET' && caregiverMatch) {
      if (!permitted(state, 'family')) return fail(403, 'Solo las familias pueden consultar perfiles de cuidadores.');
      const caregiver = getUser(state, caregiverMatch[1]);
      if (!caregiver || caregiver.role !== 'caregiver') return fail(404, 'No se encontró ese perfil.');
      return response(200, { caregiver: publicCaregiver(caregiver) });
    }
    if (route === '/api/me/profile' && method === 'GET') {
      if (!permitted(state, 'caregiver')) return fail(403, 'Solo los cuidadores pueden editar este perfil.');
      return response(200, { profile: publicCaregiver(authorized(state)) });
    }
    if (route === '/api/me/profile' && method === 'PUT') {
      if (!permitted(state, 'caregiver')) return fail(403, 'Solo los cuidadores pueden editar su perfil profesional.');
      const user = authorized(state);
      const rate = body.hourly_rate === '' || body.hourly_rate == null ? null : Number(body.hourly_rate);
      const years = body.experience_years === '' || body.experience_years == null ? null : Number(body.experience_years);
      if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 500)) return fail(400, 'Indica un precio por hora válido (0–500 €).');
      if (years !== null && (!Number.isInteger(years) || years < 0 || years > 80)) return fail(400, 'Indica una experiencia entre 0 y 80 años.');
      user.bio = String(body.bio || '').trim().slice(0, 700); user.hourly_rate = rate; user.experience_years = years;
      user.education = String(body.education || '').trim().slice(0, 300);
      user.languages = [...new Set(parseList(body.languages).map(String).map(value => value.trim().slice(0, 50)).filter(Boolean))].slice(0, 20);
      user.services = [...new Set(parseList(body.services).map(String).map(value => value.trim().slice(0, 50)).filter(Boolean))].slice(0, 20);
      user.availability = [...new Set(parseList(body.availability).filter(day => ['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'].includes(day)))];
      if (body.clear_photo) user.photo_data = null; else if (typeof body.photo_data === 'string' && body.photo_data.length < 1_400_000) user.photo_data = body.photo_data;
      save(state); return response(200, { profile: publicCaregiver(user) });
    }
    if (method === 'GET' && route === '/api/profiles') {
      const user = authorized(state); if (!user) return fail(401, 'Inicia sesión para continuar.');
      const query = String(url.searchParams.get('q') || '').toLocaleLowerCase('es');
      const profiles = state.users.filter(item => item.status === 'active' && item.id !== user.id && item.role !== user.role && (!query || item.name.toLocaleLowerCase('es').includes(query) || item.location.toLocaleLowerCase('es').includes(query))).slice(0, 100).map(item => ({ id: item.id, name: item.name, age: item.age, location: item.location, role: item.role }));
      return response(200, { profiles });
    }

    if (method === 'GET' && route === '/api/conversations') {
      const user = authorized(state); if (!user) return fail(401, 'Inicia sesión para continuar.');
      const conversations = state.conversations.filter(item => item.low_user_id === user.id || item.high_user_id === user.id).map(item => {
        const other = getUser(state, item.low_user_id === user.id ? item.high_user_id : item.low_user_id);
        const last = state.messages.filter(message => message.conversation_id === item.id).sort((a, b) => b.id - a.id)[0];
        return { id: item.id, status: item.status, created_at: item.created_at, initiator_id: item.initiator_id, other_id: other?.id, other_name: other?.name || 'Perfil de prueba', other_role: other?.role, last_message: last?.body || null, last_at: last?.created_at || null };
      }).sort((a, b) => (b.last_at || b.created_at) - (a.last_at || a.created_at));
      return response(200, { conversations });
    }
    const messagesMatch = route.match(/^\/api\/conversations\/(\d+)\/messages$/);
    if (method === 'GET' && messagesMatch) {
      const user = authorized(state); if (!user) return fail(401, 'Inicia sesión para continuar.');
      const conversation = state.conversations.find(item => item.id === Number(messagesMatch[1]) && (item.low_user_id === user.id || item.high_user_id === user.id));
      if (!conversation) return fail(404, 'No se encontró la conversación.');
      const messages = state.messages.filter(item => item.conversation_id === conversation.id).map(message => ({ ...message, sender_name: getUser(state, message.sender_id)?.name || 'Perfil de prueba' }));
      return response(200, { status: conversation.status, initiator_id: conversation.initiator_id, messages });
    }
    if (method === 'POST' && route === '/api/conversations') {
      const user = authorized(state); if (!user) return fail(401, 'Inicia sesión para continuar.');
      const target = getUser(state, body.user_id), message = String(body.message || '').trim();
      if (!target || target.id === user.id || target.role === user.role || !message || message.length > 4000) return fail(400, 'Selecciona un perfil ficticio del otro tipo de cuenta y escribe un mensaje.');
      const low = Math.min(user.id, target.id), high = Math.max(user.id, target.id);
      let conversation = state.conversations.find(item => item.low_user_id === low && item.high_user_id === high);
      if (conversation?.status === 'rejected') return fail(409, 'Esta solicitud fue rechazada.');
      if (conversation?.status === 'pending' && conversation.initiator_id !== user.id) return fail(409, 'Ya tienes una solicitud pendiente de esta persona.');
      if (!conversation) { conversation = { id: state.nextConversationId++, low_user_id: low, high_user_id: high, initiator_id: user.id, status: 'pending', created_at: now() }; state.conversations.push(conversation); }
      state.messages.push({ id: state.nextMessageId++, conversation_id: conversation.id, sender_id: user.id, body: message, created_at: now() }); save(state);
      return response(201, { conversation_id: conversation.id });
    }
    const actionMatch = route.match(/^\/api\/conversations\/(\d+)\/(accept|reject|messages)$/);
    if (method === 'POST' && actionMatch) {
      const user = authorized(state); if (!user) return fail(401, 'Inicia sesión para continuar.');
      const conversation = state.conversations.find(item => item.id === Number(actionMatch[1]) && (item.low_user_id === user.id || item.high_user_id === user.id));
      if (!conversation) return fail(404, 'No se encontró la conversación.');
      const action = actionMatch[2];
      if (action === 'accept' || action === 'reject') {
        if (conversation.initiator_id === user.id || conversation.status !== 'pending') return fail(403, 'Solo quien recibe puede responder a una solicitud pendiente.');
        conversation.status = action === 'accept' ? 'accepted' : 'rejected'; save(state); return response(200, { status: conversation.status });
      }
      const text = String(body.message || '').trim();
      if (conversation.status !== 'accepted' && !(conversation.status === 'pending' && conversation.initiator_id === user.id)) return fail(403, 'Espera a que acepten la solicitud para continuar.');
      if (!text || text.length > 4000) return fail(400, 'Escribe un mensaje de hasta 4.000 caracteres.');
      state.messages.push({ id: state.nextMessageId++, conversation_id: conversation.id, sender_id: user.id, body: text, created_at: now() }); save(state);
      return response(201, { ok: true });
    }
    return fail(404, 'Ruta no encontrada.');
  }

  window.__clickerRealFetch = window.fetch.bind(window);
  window.fetch = demoFetch;
  window.resetClickerDemo = () => { localStorage.removeItem(SESSION_KEY); localStorage.setItem(STORAGE_KEY, JSON.stringify(seed())); location.reload(); };
})();
