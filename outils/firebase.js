// Ne garde que les fonctions de Firebase utilisées par js/magasin.js.
// « npm run firebase » en fait js/firebase.js, servi avec le site.
export { initializeApp } from 'firebase/app';
export { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, connectAuthEmulator } from 'firebase/auth';
export {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
  collection, doc, query, orderBy, limit, onSnapshot, writeBatch, terminate, clearIndexedDbPersistence,
} from 'firebase/firestore';
