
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
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  ref,
  uploadBytes,
  getDownloadURL
} from "./firebase.js";

// ==========================================
// CLICKER DIAPERS 1.0
// Archivo principal: client.js
// ==========================================

let currentUser = null;
let currentProfile = null;
let currentChatId = null;

let unsubscribeChats = null;
let unsubscribeMessages = null;

// ==========================================
// ELEMENTOS HTML
// ==========================================

const $ = (id) => document.getElementById(id);

const loginForm = $("loginForm");
const registerForm = $("registerForm");

const appScreen = $("appScreen");
const authScreen = $("authScreen");

const loginNotice = $("loginNotice");
const registerNotice = $("registerNotice");
const profileNotice = $("profileNotice");

// ==========================================
// UTILIDADES
// ==========================================

function showNotice(element, message, error = false) {
  if (!element) return;

  element.textContent = message;
  element.style.color = error ? "#d93025" : "#188038";
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function showAuth() {
  if (authScreen) authScreen.style.display = "block";
  if (appScreen) appScreen.style.display = "none";
}

function showApp() {
  if (authScreen) authScreen.style.display = "none";
  if (appScreen) appScreen.style.display = "block";
}

function showPage(pageId) {
  document.querySelectorAll("[data-page]").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageId
    );
  });

  document.querySelectorAll(".page").forEach((page) => {
    page.style.display = page.id === pageId ? "block" : "none";
  });

  const target = $(pageId);
  if (target) target.style.display = "block";
}

function getDisplayName(profile, uid) {
  return profile?.displayName || profile?.name || "Usuario";
}

// ==========================================
// CAMBIAR ENTRE LOGIN Y REGISTRO
// ==========================================

$("showLoginTab")?.addEventListener("click", () => {
  if (loginForm) loginForm.style.display = "block";
  if (registerForm) registerForm.style.display = "none";
});

$("showRegisterTab")?.addEventListener("click", () => {
  if (loginForm) loginForm.style.display = "none";
  if (registerForm) registerForm.style.display = "block";
});

// ==========================================
// REGISTRO
// ==========================================

registerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = $("registerName")?.value.trim();
  const email = $("registerEmail")?.value.trim();
  const password = $("registerPassword")?.value;
  const role = $("registerRole")?.value;

  if (!name || !email || !password || !role) {
    showNotice(registerNotice, "Completa todos los campos.", true);
    return;
  }

  if (password.length < 6) {
    showNotice(
      registerNotice,
      "La contraseña debe tener al menos 6 caracteres.",
      true
    );
    return;
  }

  try {
    showNotice(registerNotice, "Creando cuenta...");

    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = result.user;

    await updateProfile(user, {
      displayName: name
    });

    const profileData = {
      uid: user.uid,
      displayName: name,
      email: user.email,
      role,
      location: "",
      bio: "",
      photoURL: "",
      createdAt: serverTimestamp()
    };

    await setDoc(doc(db, "users", user.uid), profileData);
    await setDoc(doc(db, "publicProfiles", user.uid), {
      uid: user.uid,
      displayName: name,
      role,
      location: "",
      bio: "",
      photoURL: ""
    });

    try {
      await sendEmailVerification(user);
    } catch (verificationError) {
      console.warn("No se pudo enviar la verificación:", verificationError);
    }

    showNotice(
      registerNotice,
      "Cuenta creada correctamente. Comprueba tu correo para verificarla."
    );

  } catch (error) {
    console.error(error);
    showNotice(registerNotice, getAuthError(error), true);
  }
});

// ==========================================
// INICIO DE SESIÓN
// ==========================================

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = $("loginEmail")?.value.trim();
  const password = $("loginPassword")?.value;

  if (!email || !password) {
    showNotice(loginNotice, "Introduce tu correo y contraseña.", true);
    return;
  }

  try {
    showNotice(loginNotice, "Iniciando sesión...");

    await signInWithEmailAndPassword(auth, email, password);

  } catch (error) {
    console.error(error);
    showNotice(loginNotice, getAuthError(error), true);
  }
});

// ==========================================
// RECUPERAR CONTRASEÑA
// ==========================================

$("forgotPasswordButton")?.addEventListener("click", async () => {
  const email = $("loginEmail")?.value.trim();

  if (!email) {
    showNotice(
      loginNotice,
      "Escribe tu correo electrónico primero.",
      true
    );
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showNotice(loginNotice, "Te hemos enviado un correo para cambiar la contraseña.");
  } catch (error) {
    showNotice(loginNotice, getAuthError(error), true);
  }
});

// ==========================================
// MENSAJES DE ERROR DE FIREBASE AUTH
// ==========================================

function getAuthError(error) {
  const errors = {
    "auth/email-already-in-use": "Este correo ya está registrado.",
    "auth/invalid-email": "El correo electrónico no es válido.",
    "auth/weak-password": "La contraseña es demasiado débil.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "No existe una cuenta con ese correo.",
    "auth/wrong-password": "La contraseña es incorrecta.",
    "auth/too-many-requests": "Demasiados intentos. Prueba más tarde."
  };

  return errors[error.code] || "Ha ocurrido un error. Inténtalo de nuevo.";
}

// ==========================================
// SESIÓN Y CARGA DEL PERFIL
// ==========================================

onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;

    try {
      await loadCurrentProfile();
      showApp();
      updateHeader();
      loadProfileForm();
      startChatListener();
      showPage("homePage");
    } catch (error) {
      console.error("Error cargando el perfil:", error);
      showNotice(loginNotice, "No se pudo cargar tu perfil.", true);
    }
  } else {
    currentUser = null;
    currentProfile = null;
    currentChatId = null;

    stopChatListeners();
    showAuth();
  }
});

async function loadCurrentProfile() {
  const profileRef = doc(db, "users", currentUser.uid);
  const profileSnapshot = await getDoc(profileRef);

  if (profileSnapshot.exists()) {
    currentProfile = profileSnapshot.data();
  } else {
    currentProfile = {
      uid: currentUser.uid,
      displayName: currentUser.displayName || "Usuario",
      role: "family",
      location: "",
      bio: "",
      photoURL: ""
    };

    await setDoc(profileRef, currentProfile);
  }
}

function updateHeader() {
  const name = getDisplayName(currentProfile, currentUser.uid);

  if ($("headerUserName")) {
    $("headerUserName").textContent = name;
  }
}

// ==========================================
// CERRAR SESIÓN
// ==========================================

$("logoutButton")?.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error(error);
    alert("No se pudo cerrar la sesión.");
  }
});

// ==========================================
// NAVEGACIÓN
// ==========================================

document.querySelectorAll("[data-page]").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-go-page]").forEach((button) => {
  button.addEventListener("click", () => {
    showPage(button.dataset.goPage);
  });
});

// ==========================================
// PERFIL
// ==========================================

function loadProfileForm() {
  if (!currentProfile) return;

  if ($("profileName")) {
    $("profileName").value = currentProfile.displayName || "";
  }

  if ($("profileLocation")) {
    $("profileLocation").value = currentProfile.location || "";
  }

  if ($("profileBio")) {
    $("profileBio").value = currentProfile.bio || "";
  }

  if ($("profileRole")) {
    $("profileRole").value = currentProfile.role || "";
    $("profileRole").disabled = true;
  }

  if ($("profilePhotoPreview")) {
    $("profilePhotoPreview").src =
      currentProfile.photoURL || "";
  }
}

// Subir foto de perfil

$("profilePhoto")?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];

  if (!file || !currentUser) return;

  if (!file.type.startsWith("image/")) {
    showNotice(profileNotice, "Selecciona un archivo de imagen.", true);
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showNotice(profileNotice, "La imagen no puede superar los 5 MB.", true);
    return;
  }

  try {
    showNotice(profileNotice, "Subiendo imagen...");

    const imageRef = ref(
      storage,
      `profilePhotos/${currentUser.uid}/${Date.now()}`
    );

    await uploadBytes(imageRef, file);

    const photoURL = await getDownloadURL(imageRef);

    await updateDoc(doc(db, "users", currentUser.uid), {
      photoURL
    });

    await updateDoc(doc(db, "publicProfiles", currentUser.uid), {
      photoURL
    });

    currentProfile.photoURL = photoURL;

    if ($("profilePhotoPreview")) {
      $("profilePhotoPreview").src = photoURL;
    }

    showNotice(profileNotice, "Foto de perfil actualizada.");

  } catch (error) {
    console.error(error);
    showNotice(profileNotice, "No se pudo subir la imagen.", true);
  }
});

// Guardar cambios del perfil

$("profileForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser) return;

  const displayName = $("profileName")?.value.trim();
  const location = $("profileLocation")?.value.trim();
  const bio = $("profileBio")?.value.trim();

  if (!displayName) {
    showNotice(profileNotice, "El nombre no puede estar vacío.", true);
    return;
  }

  try {
    const updatedData = {
      displayName,
      location,
      bio
    };

    await updateDoc(doc(db, "users", currentUser.uid), updatedData);
    await updateDoc(doc(db, "publicProfiles", currentUser.uid), updatedData);

    await updateProfile(currentUser, {
      displayName
    });

    currentProfile = {
      ...currentProfile,
      ...updatedData
    };

    updateHeader();

    showNotice(profileNotice, "Perfil actualizado correctamente.");

  } catch (error) {
    console.error(error);
    showNotice(profileNotice, "No se pudo guardar el perfil.", true);
  }
});

// ==========================================
// BÚSQUEDA DE USUARIOS
// ==========================================

$("searchButton")?.addEventListener("click", searchUsers);

$("searchInput")?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    searchUsers();
  }
});

async function searchUsers() {
  if (!currentUser) return;

  const searchTerm = $("searchInput")?.value.trim().toLowerCase() || "";
  const selectedRole = $("searchRole")?.value || "all";
  const resultsContainer = $("searchResults");

  if (!resultsContainer) return;

  resultsContainer.textContent = "Buscando usuarios...";

  try {
    const snapshot = await getDocs(
      collection(db, "publicProfiles")
    );

    const profiles = snapshot.docs
      .map((item) => item.data())
      .filter((profile) => profile.uid !== currentUser.uid)
      .filter((profile) => {
        const name = (profile.displayName || "").toLowerCase();
        const location = (profile.location || "").toLowerCase();

        const matchesText =
          !searchTerm ||
          name.includes(searchTerm) ||
          location.includes(searchTerm);

        const matchesRole =
          selectedRole === "all" ||
          profile.role === selectedRole;

        return matchesText && matchesRole;
      });

    resultsContainer.replaceChildren();

    if (profiles.length === 0) {
      resultsContainer.textContent = "No se han encontrado usuarios.";
      return;
    }

    profiles.forEach((profile) => {
      const card = document.createElement("div");
      card.className = "user-card";

      const name = document.createElement("h3");
      name.textContent = getDisplayName(profile, profile.uid);

      const location = document.createElement("p");
      location.textContent = profile.location || "Ubicación no indicada";

      const bio = document.createElement("p");
      bio.textContent = profile.bio || "";

      const role = document.createElement("p");
      role.textContent = profile.role || "Usuario";

      const messageButton = document.createElement("button");
      messageButton.textContent = "Enviar mensaje";

      messageButton.addEventListener("click", async () => {
        await openChat(profile);
      });

      card.append(name, location, bio, role, messageButton);
      resultsContainer.appendChild(card);
    });

  } catch (error) {
    console.error(error);
    resultsContainer.textContent =
      "No se pudo realizar la búsqueda. Comprueba tu conexión.";
  }
}

// ==========================================
// MENSAJERÍA: LISTA DE CONVERSACIONES
// ==========================================

function startChatListener() {
  if (!currentUser) return;

  if (unsubscribeChats) {
    unsubscribeChats();
  }

  const chatsQuery = query(
    collection(db, "chats"),
    where("participants", "array-contains", currentUser.uid)
  );

  unsubscribeChats = onSnapshot(chatsQuery, async (snapshot) => {
    const container = $("conversationList");
    if (!container) return;

    container.replaceChildren();

    if (snapshot.empty) {
      container.textContent = "Todavía no tienes conversaciones.";
      return;
    }

    for (const chatDocument of snapshot.docs) {
      const chat = chatDocument.data();

      const otherUid = chat.participants.find(
        (uid) => uid !== currentUser.uid
      );

      if (!otherUid) continue;

      let otherProfile = {};

      try {
        const profileSnapshot = await getDoc(
          doc(db, "publicProfiles", otherUid)
        );

        if (profileSnapshot.exists()) {
          otherProfile = profileSnapshot.data();
        }
      } catch (error) {
        console.warn("No se pudo cargar un contacto:", error);
      }

      const button = document.createElement("button");
      button.className = "conversation-item";

      const name = getDisplayName(otherProfile, otherUid);
      button.textContent = `${name} — ${chat.lastMessage || "Nueva conversación"}`;

      button.addEventListener("click", () => {
        selectChat(chatDocument.id, otherProfile, otherUid);
      });

      container.appendChild(button);
    }
  }, (error) => {
    console.error("Error cargando conversaciones:", error);
  });
}

// ==========================================
// ABRIR O CREAR CONVERSACIÓN
// ==========================================

async function openChat(otherProfile) {
  if (!currentUser || !otherProfile?.uid) return;

  try {
    const chatsQuery = query(
      collection(db, "chats"),
      where("participants", "array-contains", currentUser.uid)
    );

    const snapshot = await getDocs(chatsQuery);

    let existingChat = null;

    snapshot.forEach((chatDocument) => {
      const participants = chatDocument.data().participants || [];

      if (
        participants.length === 2 &&
        participants.includes(otherProfile.uid)
      ) {
        existingChat = chatDocument;
      }
    });

    let chatId;

    if (existingChat) {
      chatId = existingChat.id;
    } else {
      const newChat = await addDoc(collection(db, "chats"), {
        participants: [currentUser.uid, otherProfile.uid],
        lastMessage: "",
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp()
      });

      chatId = newChat.id;
    }

    await selectChat(chatId, otherProfile, otherProfile.uid);
    showPage("messagesPage");

  } catch (error) {
    console.error(error);
    alert("No se pudo abrir la conversación.");
  }
}

// ==========================================
// SELECCIONAR CONVERSACIÓN
// ==========================================

async function selectChat(chatId, otherProfile, otherUid) {
  currentChatId = chatId;

  if (unsubscribeMessages) {
    unsubscribeMessages();
  }

  const chatHeader = $("chatHeader");

  if (chatHeader) {
    chatHeader.textContent =
      getDisplayName(otherProfile, otherUid);
  }

  const messagesContainer = $("chatMessages");

  if (!messagesContainer) return;

  messagesContainer.textContent = "Cargando mensajes...";

  const messagesQuery = query(
    collection(db, "chats", chatId, "messages"),
    orderBy("createdAt", "asc")
  );

  unsubscribeMessages = onSnapshot(messagesQuery, (snapshot) => {
    messagesContainer.replaceChildren();

    snapshot.forEach((messageDocument) => {
      const message = messageDocument.data();

      const messageElement = document.createElement("div");
      messageElement.className =
        message.senderId === currentUser.uid
          ? "message message-own"
          : "message message-other";

      messageElement.textContent = message.text || "";

      messagesContainer.appendChild(messageElement);
    });

    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }, (error) => {
    console.error("Error cargando mensajes:", error);
    messagesContainer.textContent = "No se pudieron cargar los mensajes.";
  });
}

// ==========================================
// ENVIAR MENSAJES
// ==========================================

$("chatForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!currentUser || !currentChatId) return;

  const input = $("chatInput");
  const text = input?.value.trim();

  if (!text) return;

  try {
    input.disabled = true;

    await addDoc(
      collection(db, "chats", currentChatId, "messages"),
      {
        senderId: currentUser.uid,
        text,
        createdAt: serverTimestamp()
      }
    );

    await updateDoc(doc(db, "chats", currentChatId), {
      lastMessage: text,
      lastMessageAt: serverTimestamp()
    });

    input.value = "";

  } catch (error) {
    console.error(error);
    alert("No se pudo enviar el mensaje.");
  } finally {
    input.disabled = false;
  }
});

// ==========================================
// DETENER ESCUCHAS DE FIRESTORE
// ==========================================

function stopChatListeners() {
  if (unsubscribeChats) {
    unsubscribeChats();
    unsubscribeChats = null;
  }

  if (unsubscribeMessages) {
    unsubscribeMessages();
    unsubscribeMessages = null;
  }
}

// ==========================================
// INICIO
// ==========================================

console.log("Clicker Diapers 1.0 iniciado.");
