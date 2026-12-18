// Import the functions you need from the SDKs you need
import { initializeApp, type FirebaseApp } from "firebase/app";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getAuth, type Auth } from "firebase/auth";
import { obtenerAuthLocal } from "./src/lib/authLocal";

// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Config por modo de Vite, igual que `src/constants/api.ts`. Los fallbacks son
// los de PRODUCCIÓN a propósito: un build sin `.env` sale apuntando a prod, no
// a dev. Antes esto era un archivo fijo con los valores de dev commiteados y un
// `firebase.ts.prod-backup` al lado — la v1.14.0 se publicó autenticando contra
// msp-dev-96ff5 porque nadie restauró el respaldo antes de compilar.
//
// El entorno de pruebas comparte el proyecto Firebase de dev (msp-dev-96ff5);
// sus valores viven en `.env.development` y `.env.test`.
export let app: FirebaseApp;
export let secondaryApp: FirebaseApp;
export let db: Firestore;
export let auth: Auth;
export let secondaryAuth: Auth;

if (import.meta.env.DEV && import.meta.env.VITE_AUTH_LOCAL === "true") {
  const authLocal = obtenerAuthLocal();
  auth = authLocal.auth;
  secondaryAuth = authLocal.auth;
  app = null as unknown as FirebaseApp;
  secondaryApp = null as unknown as FirebaseApp;
  db = null as unknown as Firestore;
} else {
  const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "AIzaSyDRXzWxvwZcs9qVjKvrjoMOOynPwyF0sBo",
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "msp-db-1c2ce.firebaseapp.com",
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "msp-db-1c2ce",
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "msp-db-1c2ce.appspot.com",
    messagingSenderId: import.meta.env.VITE_FIREBASE_SENDER_ID ?? "519103475417",
    appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "1:519103475417:web:d1b83f6d6e17d6e2d898c8",
  };

  // Initialize Firebase - Primary app for admin
  app = initializeApp(firebaseConfig);

  // Initialize Firebase - Secondary app for user creation (avoids session conflicts)
  secondaryApp = initializeApp(firebaseConfig, "secondary");

  db = getFirestore(app);

  auth = getAuth(app);

  secondaryAuth = getAuth(secondaryApp);
}
