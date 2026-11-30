
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getFirestore,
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
  limit,
  onSnapshot,
  serverTimestamp,
  runTransaction
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  getStorage,
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-storage.js";

// CONFIGURACIÓN DE CLICKER DIAPERS
const firebaseConfig = {
  apiKey: "AIzaSyBDkfciJaOitzHEM2bugbQsZ5_pdvw-YCQ",
  authDomain: "clicker-diapers-web-demo.firebaseapp.com",
  projectId: "clicker-diapers-web-demo",
  storageBucket: "clicker-diapers-web-demo.firebasestorage.app",
  messagingSenderId: "205250785818",
  appId: "1:205250785818:web:0d86e2722d8505303857a3"
};

// INICIALIZACIÓN
const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// EXPORTAR SERVICIOS Y FUNCIONES
export {
  app,
  auth,
  db,
  storage,

  // AUTENTICACIÓN
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,

  // FIRESTORE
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
  limit,
  onSnapshot,
  serverTimestamp,
  runTransaction,

  // STORAGE
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
};
