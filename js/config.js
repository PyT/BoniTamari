// Réglages de la base Firebase. Tant que « firebase » vaut null, le site
// fonctionne en mode essai : les données restent dans le navigateur.
// Ces valeurs ne sont pas secrètes : ce sont les règles (firestore.rules)
// et le mot de passe de la troupe qui protègent les données.
export const config = {
  firebase: {
    apiKey: 'AIzaSyCj2vs-y10Qd-gJpsrvqL5tXCNLiybna_U',
    authDomain: 'bonitamari.firebaseapp.com',
    projectId: 'bonitamari',
    storageBucket: 'bonitamari.firebasestorage.app',
    messagingSenderId: '252965941269',
    appId: '1:252965941269:web:022819e2cbd19d73d15e1c',
  },
  // Nom de la base Firestore.
  base: '(default)',
  // Adresse de l'utilisateur commun créé dans Firebase Authentication. Elle est visible
  // de tous : ne pas mettre d'adresse personnelle. Elle n'a pas besoin d'exister.
  compteTroupe: 'troupe@bonitamari.firebaseapp.com',
};
