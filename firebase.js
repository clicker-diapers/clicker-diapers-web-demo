
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBDkfciJaOitzHEM2bugbQsZ5_pdvw-YCQ",
  authDomain: "clicker-diapers-web-demo.firebaseapp.com",
  projectId: "clicker-diapers-web-demo",
  storageBucket: "clicker-diapers-web-demo.firebasestorage.app",
  messagingSenderId: "205250785818",
  appId: "1:205250785818:web:0d86e2722d8505303857a3"
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

export {
  app,
  auth,
  db,

  // Autenticación
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,

  // Firestore
  doc,
  setDoc,
  getDoc,
  serverTimestamp
};
