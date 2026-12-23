// Initialisation Firebase (une seule fois) + fonctions réexportées
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence,
  onAuthStateChanged, signInWithEmailAndPassword, signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  collection, doc, onSnapshot, query, where, orderBy, limit, writeBatch,
  increment, Timestamp, arrayUnion, getDoc, getDocs, getDocFromServer, getDocsFromServer,
  runTransaction, waitForPendingWrites, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './config.js';

export const configured = !!firebaseConfig.apiKey;
export let auth = null, db = null;
if (configured) {
  const app = initializeApp(firebaseConfig);
  // même stockage que getAuth (les téléphones restent connectés), sans les scripts Google inutiles ici
  auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true // un champ absent (anciennes fiches v1) ne bloque plus l'enregistrement
  });
}
export {
  onAuthStateChanged, signInWithEmailAndPassword, signOut,
  collection, doc, onSnapshot, query, where, orderBy, limit, writeBatch,
  increment, Timestamp, arrayUnion, getDoc, getDocs, getDocFromServer, getDocsFromServer,
  runTransaction, waitForPendingWrites, serverTimestamp
};
