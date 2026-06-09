import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey:            process.env.REACT_APP_FIREBASE_API_KEY            ?? "AIzaSyAawttVcBd7U-x3tzEaooHT02KXfK5rCcA",
  authDomain:        process.env.REACT_APP_FIREBASE_AUTH_DOMAIN        ?? "phishguard-40f8e.firebaseapp.com",
  projectId:         process.env.REACT_APP_FIREBASE_PROJECT_ID         ?? "phishguard-40f8e",
  storageBucket:     process.env.REACT_APP_FIREBASE_STORAGE_BUCKET     ?? "phishguard-40f8e.firebasestorage.app",
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID ?? "1091250457466",
  appId:             process.env.REACT_APP_FIREBASE_APP_ID             ?? "1:1091250457466:web:aaa3f59ebea783f90ea4c3",
};

const app = initializeApp(firebaseConfig);

export const auth           = getAuth(app);
export const db             = getFirestore(app);
export const functions      = getFunctions(app);
export const googleProvider = new GoogleAuthProvider();

export default app;
